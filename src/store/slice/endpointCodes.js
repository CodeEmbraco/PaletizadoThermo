export const endpointsCodes = (error, dispatch, setState) => {
    if (typeof dispatch !== "function" || typeof setState !== "function") {
      return;
    }

    if (error?.code === "ERR_NETWORK" || !error?.response) {
      dispatch(
        setState({
          code: 500,
          msg: error?.message || "internal server error",
          state: true,
        })
      );
      return;
    }

    switch (error.response.status) {
      case 400: {
        dispatch(
          setState({
            code: 400,
            msg: error.response.data?.msg || error.response.statusText || "Bad Request",
            state: true,
          })
        );
        break;
      }
      case 401: {
        dispatch(
          setState({
            code: 401,
            msg: error.response.statusText || "Unauthorized",
            state: true,
          })
        );
        break;
      }
      case 404: {
        dispatch(
          setState({
            code: 404,
            msg: error.response.statusText || "Not Found",
            state: true,
          })
        );
        break;
      }
      case 500: {
        dispatch(
          setState({
            code: 500,
            msg: "internal server error",
            state: true,
          })
        );
        break;
      }
      default: {
        dispatch(
          setState({
            code: error.response.status || 500,
            msg: error.response.data?.msg || error.response.statusText || "Unexpected error",
            state: true,
          })
        );
        break;
      }
    }
  };